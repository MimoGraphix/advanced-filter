(function ($) {

    var settings = {}

    var methods = {
        init: function (options) {
            var defaults = {
                id: null,
                element_type: null,
                items: [],
                presenter: {},
                active_input: 0,
                query_search: true,
                inputs: [
                    'column',
                    'values',
                ],
                messages: {
                    'column': 'No asi nie ty kokot!', //TODO: toto zmeniť na texty @Mario
                    'values': 'Kurva máš možnosti!! pyče!!!',
                },
                validators: {
                    'column': function (value, tag, settings) {
                        for (var i = 0; i < settings.presenter.length; i++) {
                            var item = settings.presenter[i];

                            if (typeof item['title'] == "undefined") {
                                continue
                            }

                            if (item['field'].toLowerCase() === value.toLowerCase() || item['title'].toLowerCase() === value.toLowerCase()) {
                                return true;
                            }
                        }

                        if (settings.query_search) {
                            return false;
                        }

                        throw new Error(settings.messages['column'])
                    },
                    'values': function (value, tag, settings) {
                        var data = JSON.parse($(tag).find('input.filter-tag-data').val());
                        var column = settings.presenter.filter(function (item) {
                            return item['field'] === data['column']['id'];
                        })

                        if (column.length === 1 && typeof column[0]['filterData'] !== "undefined") {
                            switch (column[0]['filterData'].substring(0, 3)) {
                                case 'url':
                                    break;
                                case 'jso':
                                    var filterData = JSON.parse(column[0]['filterData'].substring(column[0]['filterData'].indexOf(':') + 1, column[0]['filterData'].length));

                                    for (data in filterData) {
                                        if (filterData[data].replace('&euro;', '€') == value) {
                                            return true;
                                        }
                                    }

                                    throw new Error(settings.messages['values'])
                                default:
                            }
                        } else {
                            console.log(value.trim().length);
                            if (value.trim().length === 0) {
                                throw new Error(settings.messages['values'])
                            }
                        }

                        return true;
                    },
                },
                suggestions: {
                    'column': function (value, tag, settings) {
                        var filtered = [];
                        if (value.length > 0) {
                            value.replace(/[-[\]{}()*+?.,\\^$|]/g, "\\$&")
                            var PATTERN = new RegExp(value, 'i');
                            filtered = settings.presenter.filter(function (field) {
                                return PATTERN.test(field['title'] + ' ' + field['field']);
                            });
                        } else {
                            filtered = [...settings.presenter];
                        }

                        if (settings.query_search) {
                            filtered.unshift({
                                'field': '_query',
                                'title': 'Search',
                            })
                        }
                        return filtered;
                    },
                    'values': function (value, tag, settings) {
                        var data = JSON.parse($(tag).find('input.filter-tag-data').val());
                        var column = settings.presenter.filter(function (item) {
                            return item['field'] === data['column']['id'];
                        })

                        if (column.length === 1 && typeof column[0]['filterData'] !== "undefined") {
                            column = column[0];
                            var filterDataSource = column['filterData'].substring(column['filterData'].indexOf(':') + 1, column['filterData'].length);
                            console.log(column['filterData'].substring(0, 3));

                            switch (column['filterData'].substring(0, 3)) {
                                case 'url':
                                    var json = [];
                                    $.ajax({
                                        url: filterDataSource,
                                        method: 'POST',
                                        data: {
                                            element_type: settings.element_type,
                                            field: column['field'],
                                            query: value,
                                        },
                                        dataType: 'json',
                                        success: function (data) {
                                            json = data;
                                        }
                                    });

                                    return data;
                                case 'jso':
                                    return JSON.parse(filterDataSource);
                            }
                        }

                        return [];
                    },
                },
                onTagConfirm: function (tag, data) {
                    console.log("add", tag, data);
                },
                onTagRemove: function (tag, data) {
                    console.log("remove", tag, data);
                }
            };

            var settings = $.extend({}, defaults, options);

            var $filterInput = this;
            if (typeof $filterInput.attr('id') === "undefined" || $filterInput.attr('id') === "") {
                settings.id = (Math.random() + 1).toString(36).substring(7);
                $filterInput.attr('id', '#' + settings.id);
            } else {
                settings.id = $filterInput.attr('id');
            }

            $filterInput.addClass('big-input-design');
            $filterInput.data("advancedFilter", settings);

            $(options.items).each(function () {
                methods.addTag.apply($filterInput, [this]);
            })

            $filterInput.on('click', '.filter-tag-remove', function (e) {
                console.log(e)
                methods.removeTag.apply($filterInput, [this.closest('.filter-tag')]);
            });

            $filterInput.click(function (e) {
                console.log(e)
                if ($(e.target).is($filterInput)) {

                    methods.cancelEdit.apply(this)

                    if ($filterInput.find('.filter-tag-new').size() === 1 && $filterInput.find('.filter-tag-new').is(':visible')) {
                        methods.focusToInput.apply($filterInput, [settings.inputs[settings.active_input]])
                        console.log('new field visible!')
                        return;
                    }

                    e.preventDefault();
                    methods.initNewTag.apply($filterInput);
                }
            });

            $filterInput.on('focus', 'input[type=text]', function (e) {
                console.log(e, 'focus')
                methods.resizeInput.apply($filterInput, [this]);
            })

            $filterInput.on('blur', 'input[type=text]', function (e) {
                console.log(e, 'blur')
                if ($(e.originalEvent).hasClass('filter-tag-hints')) {
                    methods.hideHints.apply($filterInput)
                }
            })

            $filterInput.on('keyup', 'input[type=text]', function (e) {
                console.log(e, 'keyup')
                methods.resizeInput.apply($filterInput, [this]);
                methods.showHints.apply($filterInput, [this, e]);
            })

            $filterInput.on('keydown', 'input[type=text]', function (e) {
                console.log(e, 'keydown')
                if (methods.moveInHints.apply($filterInput, [this, e])) {
                    e.preventDefault();
                }

                var tag = $(e.target).closest('.filter-tag');

                if (e.keyCode === 8 && tag.find('input[data-type=' + settings.inputs[settings.active_input] + ']').val().length === 0) {
                    methods.destroyNewTag.apply($filterInput);

                }
            })

            $filterInput.on('keyup', '.filter-tag-new input[type=text]', function (e) {
                console.log(e, 'keyup')
                if (e.keyCode === 27) {
                    methods.destroyNewTag.apply($filterInput);

                }
            })

            $filterInput.on('keyup', '.filter-tag-edit input[type=text]', function (e) {
                console.log(e, 'keyup')
                if (e.keyCode === 27) {
                    methods.cancelEdit.apply($filterInput);

                }
            })

            $filterInput.on('mouseover', '.filter-tag-hints ul li', function (e) {
                methods.focusItem.apply($filterInput, [this, e]);
            });

            $filterInput.on('click', '.filter-tag-hints ul li', function (e) {
                console.log(e, 'click')
                methods.clickItem.apply($filterInput, [this, e]);
            });

            $filterInput.on('click', '.filter-tag', function (e) {
                console.log(e, 'click')
                if ($(this).hasClass('filter-tag-new')) {
                    return;
                }
                methods.reactivateTag.apply($filterInput, [this])
            });

            return $filterInput;
        },
        reactivateTag: function (tag) {
            var settings = $(this).data('advancedFilter');

            methods.cancelEdit.apply(this, [tag])
            $(tag).addClass('filter-tag-edit');

            settings.active_input = settings.inputs.length - 1;
            var lastInput = settings.inputs[settings.active_input]
            var lastSpan = $(tag).find('.filter-tag-' + lastInput);
            var input = $(tag).find('[data-type="' + lastInput + '"]');
            if (input.size() === 0) {
                input = $('<input type="text" data-type="' + lastInput + '" name="' + settings.id + '_' + lastInput + '" autocomplete="off" style="filter-tag-' + lastInput + '">');
            }
            input.val(lastSpan.text());
            lastSpan.after(input);
            input.focus();
            methods.resizeInput.apply(this, [input[0]]);
            methods.destroyNewTag.apply(this);
        },
        cancelEdit: function () {
            $(this).find('.filter-tag-edit').removeClass('filter-tag-edit');
        },
        newItemObject: function (item) {
            if (typeof item == "undefined") {
                item = {
                    "column": {},
                    "values": []
                }
            } else {
                if (typeof item['column']['id'] === "undefined" || item['column']['id'] === "" || item['column']['id'] === "_query") {
                    item['column'] = {
                        'id': '_query',
                        'title': ''
                    }
                }
                console.log(item);
            }

            return item;
        },
        addTag: function (item, with_inputs = false) {
            item = methods.newItemObject.apply(this, [item])

            var settings = $(this).data('advancedFilter');

            var html = '<div class="filter-tag">' +
                '<input name="ultra-filter[]" class="filter-tag-data" type="hidden" value=\'' + JSON.stringify(item) + '\'>' +
                '<span class="filter-tag-column" style="' + (with_inputs ? "display: none;" : "") + '">' + (item.column.title ?? "") + '</span>';

            if (with_inputs) {
                html = html + '<input type="text" data-type="column" name="' + settings.id + '_column" autocomplete="off" style="filter-tag-column">'
            }

            if (typeof item.column['title'] !== "undefined" && item.column['id'] !== "_query") {
                html = html +
                    '<span class="filter-tag-sign after_column ' + (with_inputs ? "hidden" : "") + '">:</span>';
            }

            html = html +
                '<span class="filter-tag-values" style="' + (with_inputs ? "display: none;" : "") + '">' + methods.displayValues.apply(this, [item.values]) + '</span>';

            if (with_inputs) {
                html = html + '<input type="text" data-type="values" name="' + settings.id + '_values" autocomplete="off" style="filter-tag-values">'
                html = html + '<div class="filter-tag-hints" style="display: none;">' +
                    '<ul></ul>' +
                    '</div>'
            }

            html = html +
                '<span class="glyph-icon icon-close filter-tag-remove"></span>' +
                '</div>';

            html = $(html);
            $('#' + settings.id).append(html);
            return html;
        },
        displayValues: function (values) {
            var string = [];
            $(values).each(function (key, value) {
                if (typeof value === "string") {
                    string.push(value)
                } else {
                    string.push(value['title'])
                }
            });

            return string.join(', ')
        },
        removeTag: function (tag) {
            var settings = $(this).data('advancedFilter');

            tag.remove();
            settings.onTagRemove(JSON.parse($(tag).find('input.filter-tag-data').val()), methods.getData.apply(this))
        },
        resizeInput: function (input) {
            input.style.width = (input.value.length + 2) + "ch";
        },
        initNewTag: function (input) {
            var settings = $(this).data('advancedFilter');
            settings.active_input = 0;

            var newInputTag = $(this).find('.filter-tag-new');
            if (newInputTag.size() == 0) {
                newInputTag = methods.addTag.apply($('#' + settings.id), [undefined, true]);
                newInputTag.addClass('filter-tag-new');
            }

            newInputTag.css('display', 'inline-block');

            methods.focusToInput.apply(this, [settings.inputs[settings.active_input]])
        },
        destroyNewTag: function () {
            var settings = $(this).data('advancedFilter');
            settings.active_input = 0;
            $('#' + settings.id).find('.filter-tag-new').remove();
        },
        confirm: function (value, id, tag) {
            var settings = $(this).data('advancedFilter');
            var activeInput = settings.inputs[settings.active_input];

            var isEdit = $(tag).hasClass('filter-tag-edit');

            var input = $(tag).find('input[data-type=' + activeInput + ']');
            var dataInput = input.parent().find('input.filter-tag-data');

            var span = input.parent().find('.filter-tag-' + activeInput)

            var _value = input.val();
            if (typeof value != "undefined") {
                _value = value
            }

            if (typeof settings.validators[activeInput] !== "undefined") {
                try {
                    var v = settings.validators[activeInput](_value, tag, settings);
                    if (settings.query_search && !v) {
                        settings.active_input++;

                        activeInput = settings.inputs[settings.active_input];
                        input = $(this).find('input[data-type=' + activeInput + ']');
                        dataInput = input.parent().find('input.filter-tag-data');

                        span = input.parent().find('.filter-tag-' + activeInput)

                        settings.validators[activeInput](_value, tag, settings);
                    }
                } catch (e) {
                    alert(e.message);
                    console.log(e)
                    return;
                }
            }

            span.text(_value)
            if (!isEdit) {
                span.css('display', 'inline');
                input.attr('type', 'hidden');
            }

            var data = JSON.parse(dataInput.val());
            console.log(data);

            data[activeInput] = {
                "title": _value,
                "id": typeof id == "undefined" ? _value : id,
            }

            dataInput.val(JSON.stringify(data))

            methods.hideHints.apply(this)

            $(this).find('.after_' + activeInput).removeClass('hidden')

            if (isEdit) {
                settings.onTagConfirm(data, methods.getData.apply(this))
                methods.cancelEdit.apply(this)
            } else {
                settings.active_input++;
                if (settings.active_input >= settings.inputs.length) {
                    methods.addTag.apply(this, [data])
                    methods.destroyNewTag.apply(this)
                    methods.initNewTag.apply(this)
                    settings.onTagConfirm(data, methods.getData.apply(this))
                } else {
                    methods.focusToInput.apply(this, [settings.inputs[settings.active_input]])
                }
            }
        },
        getData: function () {
            var settings = $(this).data('advancedFilter');

            var data = []
            $('#' + settings.id).find('.filter-tag:not(.filter-tag-new)').each(function () {
                data.push(JSON.parse($(this).find('input.filter-tag-data').val()));
            })

            return data;
        },
        focusToInput: function (input_name) {
            var settings = $(this).data('advancedFilter');
            var newInputTag = $('#' + settings.id).find('.filter-tag-new');

            newInputTag.find('[name=' + settings.id + '_' + input_name + ']').focus();
            methods.showHints.apply(this, [newInputTag.find('[name=' + settings.id + '_' + input_name + ']')]);
        },
        focusItem: function (item) {
            item = $(item)
            item.parent().find('.focus').removeClass('focus');
            item.addClass('focus');
        },
        moveInHints: function (input, e) {
            var settings = $(this).data('advancedFilter');

            if (typeof e != "undefined" && (
                e.keyCode !== 9 && // tab
                e.keyCode !== 13 && // enter
                e.keyCode !== 38 &&  // up
                e.keyCode !== 40 &&  // down
                e.keyCode !== 186 // :
            )) {
                return false;
            }

            var hints = $(this).find('.filter-tag-hints');
            var actual = hints.find('ul').find('.focus');

            if (e.keyCode === 9 || e.keyCode === 13) {
                if (actual.length === 1) {
                    $(input).val(actual.text())
                    methods.confirm.apply(this, [actual.attr('data-value'), actual.attr('data-id'), $(input).closest('.filter-tag')])
                } else {
                    methods.confirm.apply(this, [undefined, undefined, $(input).closest('.filter-tag')])
                }

                return true;
            }

            if (e.keyCode === 186 && settings.active_input === 0) {
                methods.confirm.apply(this, [actual.attr('data-value'), actual.attr('data-id'), $(input).closest('.filter-tag')])
            }

            if (actual.length === 0) {
                actual = hints.find('ul li:first-child');
                actual.addClass('focus');
                return true;
            }

            if (e.keyCode === 38) { // up
                if (actual.prev().length === 1) {
                    methods.focusItem.apply(this, [actual.prev()]);
                }
            } else if (e.keyCode === 40) { // down
                if (actual.next().length === 1) {
                    methods.focusItem.apply(this, [actual.next()]);
                }
            }
            return true;
        },
        hideHints: function () {
            var hints = $(this).find('.filter-tag-hints');
            hints.css('display', 'none');
        },
        showHints: function (input, e) {
            var settings = $(this).data('advancedFilter');

            if (typeof e != "undefined" && (e.keyCode === 37 || e.keyCode === 38 || e.keyCode === 39 || e.keyCode === 40)) {
                // console.log('Kokot!');
                return
            }

            var hints = $(this).find('.filter-tag-hints');
            hints.css('display', 'block');
            hints.find('li').remove();

            var ul = hints.find('ul');
            var _value = $(input).val().trim();
            var suggestions = settings.suggestions[$(input).attr('data-type')](_value, $(input).closest('.filter-tag'), settings);
            $.each(suggestions, function (key, item) {
                // console.log(item);

                if (typeof item === "object") {
                    if (typeof item['title'] == "undefined") {
                        return
                    }

                    if (item['searchable'] === false && item['isReportable'] === false) {
                        return
                    }

                    ul.append('<li data-id="' + item['field'] + '" data-value="' + item['title'] + '">' + item['title'] + '</li>')
                } else {
                    ul.append('<li data-id="' + key + '" data-value="' + item + '">' + item + '</li>')
                }
            })

            if (ul.find('li').size() === 0) {
                hints.css('display', 'none');
            }
        },
        clickItem: function (item) {
            item = $(item)
            methods.confirm.apply(this, [item.attr('data-value'), item.attr('data-id'), item.closest('.filter-tag')]);
        },
    }

    $.fn.advancedFilter = function (methodOrOptions) {

        if (methods[methodOrOptions]) {
            return methods[methodOrOptions].apply(this, Array.prototype.slice.call(arguments, 1));
        } else if (typeof methodOrOptions === 'object' || !methodOrOptions) {
            // Default to "init"
            return methods.init.apply(this, arguments);
        } else {
            $.error('Method ' + methodOrOptions + ' does not exist on jQuery.formLine');
        }

    };

})(jQuery);
